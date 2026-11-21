import React from 'react';
import Button from '~/uikit/buttons/components/button';
import { SlideAction } from '../slides.types';

const SlidePlayerNavigation = ({
  primaryAction,
  secondaryAction,
  onActionClicked,
}: {
  primaryAction?: SlideAction,
  secondaryAction?: SlideAction,
  onActionClicked: (action: string) => void,
}) => {
  return (
    <div className="pb-4 px-4">
      <div className="flex">
        <div className="mr-2 w-full">
          {(secondaryAction) && (
            <Button
              text={secondaryAction.text}
              isDisabled={secondaryAction.isDisabled}
              color={secondaryAction.color}
              isFullWidth
              onClick={() => onActionClicked(secondaryAction.action)}
            />
          )}
        </div>
        <div className="ml-2 w-full">
          {(primaryAction) && (
            <Button
              text={primaryAction.text}
              isDisabled={primaryAction.isDisabled}
              color={primaryAction.color}
              isFullWidth
              onClick={() => onActionClicked(primaryAction.action)}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default SlidePlayerNavigation;
